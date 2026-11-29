//Course class holds the details for one course from the JSON file. properties use double underscores to show they are meant to be private (course convention)
class Course
{
    constructor(courseData)
    {
        //clean each field so missing/invalid values all end up as null instead of undefined, "", or the wrong type
        this.__id = Course.cleanText(courseData.id);
        this.__title = Course.cleanText(courseData.title);
        this.__department = Course.cleanText(courseData.department);
        this.__level = Course.cleanNumber(courseData.level);
        this.__credits = Course.cleanNumber(courseData.credits);
        this.__instructor = Course.cleanText(courseData.instructor);
        this.__description = Course.cleanText(courseData.description);
        this.__semester = Course.cleanText(courseData.semester);
    }

    //convert a value to a trimmed string, or null if it is missing or empty. static so it can be called without making a Course object first
    static cleanText(value)
    {
        if(value === null || value === undefined) //missing field
        {
            return null;
        }
        let text = String(value).trim(); //String() accounts for numbers being used where text was expected (e.g. id: 101)
        return text === "" ? null : text; //if the string is empty after trimming, treat it as missing; otherwise, return the text
    }

    //convert a value to a number, or null if it can't be read as a number. accounts for string inputs like "300"
    static cleanNumber(value)
    {
        if(value === null || value === undefined || String(value).trim() === "") //Number("") and Number(null) give 0, so check these first
        {
            return null;
        }
        let number = Number(value);
        return Number.isNaN(number) ? null : number; //if it isn't a valid number, return null; otherwise, return the number
    }

    //getters let other code read the values with course.title instead of course.__title
    get id()
    {
        return this.__id;
    }

    get title()
    {
        return this.__title;
    }

    get department()
    {
        return this.__department;
    }

    get level()
    {
        return this.__level;
    }

    get credits()
    {
        return this.__credits;
    }

    get instructor()
    {
        return this.__instructor;
    }

    get description()
    {
        return this.__description;
    }

    get semester()
    {
        return this.__semester;
    }

    //return a field as display text. ?? replaces null with "N/A" so every missing field is shown the same way
    getDisplayValue(fieldName)
    {
        return String(this[fieldName] ?? "N/A");
    }

    //return [label, value] pairs for the details panel in the order they should be shown. description is left out since it gets its own paragraph
    getDetailRows()
    {
        let fields = [["Title", "title"], ["Department", "department"], ["Level", "level"], ["Credits", "credits"], ["Instructor", "instructor"], ["Semester", "semester"]];
        return fields.map(([label, fieldName]) => [label, this.getDisplayValue(fieldName)]); //swap each fieldName for its display text
    }

    //turn the semester into a number that sorts in date order, e.g. "Fall 2025" -> 2025 * 10 + 3 = 20253. returns null if the semester is missing or not in the "Season YYYY" format
    get semesterSortValue()
    {
        if(this.__semester === null)
        {
            return null;
        }
        let seasonOrder = ["Winter", "Spring", "Summer", "Fall"]; //order of seasons within one year
        let parts = this.__semester.split(" "); //parts is [season, year]
        if(parts.length !== 2)
        {
            return null;
        }
        let seasonIndex = seasonOrder.indexOf(parts[0]);
        if(seasonIndex === -1 || !/^\d{4}$/.test(parts[1])) //check the season is valid and the year is exactly 4 digits
        {
            return null;
        }
        return Number(parts[1]) * 10 + seasonIndex; //year * 10 leaves room for the season index (0-3) in the last digit
    }
}